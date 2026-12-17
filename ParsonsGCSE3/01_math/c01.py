import math
COVERAGE = 12
width = float(input("Wall width in metres: "))
height = float(input("Wall height in metres: "))
# start
area = width * height
tins = math.ceil(area / COVERAGE)
print("You need " + str(tins) + " tins")
tins = math.floor(area / COVERAGE) #distractor
tins = round(area / COVERAGE) #distractor
# end
