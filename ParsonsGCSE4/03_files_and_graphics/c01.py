# Weather records
# Read the file
readings = []
file = open("temperatures.csv", "r")
# start
for line in file:
    fields = line.strip().split(",")
    readings.append([fields[0], float(fields[1])])
file.close()
    readings.append([fields[0], fields[1]]) #distractor
# end
# Find the hottest and coldest days
hottest = 0
coldest = 0
# start
for index in range(1, len(readings)):
    if readings[index][1] > readings[hottest][1]:
        hottest = index
    elif readings[index][1] < readings[coldest][1]:
        coldest = index
    if readings[index][1] > hottest: #distractor
# end
# Work out the mean
total = 0
# start
for reading in readings:
    total = total + reading[1]
    total = total + readings[1] #distractor
# end
mean = total / len(readings)
print("Hottest: " + readings[hottest][0])
print("Coldest: " + readings[coldest][0])
print("Mean: {:.1f}".format(mean))
