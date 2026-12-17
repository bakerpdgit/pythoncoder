colours = ["blue", "green", "indigo", "red", "yellow"]
colour = input("Enter a new colour: ")
# start
index = 0
while index < len(colours) and colours[index] < colour:
    index = index + 1
colours.insert(index, colour)
print("In order: " + str(colours))
while colours[index] < colour and index < len(colours): #distractor
# end
