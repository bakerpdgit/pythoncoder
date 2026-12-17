import math
eggs = int(input("How many eggs? "))
# start
boxes = math.floor(eggs / 6)
left = eggs - boxes * 6
print(str(boxes) + " full boxes and " + str(left) + " left over")
boxes = math.ceil(eggs / 6) #distractor
# end
